package com.printguard.ai;

import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/** Generates small, real extrusion meshes without a Python process or model weights. */
final class CpuModelGenerator {
    private static final int GRID = 36;
    private static final Pattern SIZE = Pattern.compile("(?i)\\b(\\d{1,3}(?:\\.\\d+)?)\\s*mm\\b");

    private CpuModelGenerator() {}

    static Map<String, Object> text(String prompt, Path target, String format) {
        String text = prompt == null ? "" : prompt.toLowerCase(Locale.ROOT);
        if (text.length() > 500) return failure("Use a prompt of at most 500 characters.");
        String shape = switch (text) {
            case String value when value.matches(".*\\b(gear|cog)\\b.*") -> "gear";
            case String value when value.matches(".*\\b(ring|washer|tube)\\b.*") -> "ring";
            case String value when value.matches(".*\\b(cylinder|disc|disk|round)\\b.*") -> "cylinder";
            case String value when value.matches(".*\\b(box|cube|block|plate)\\b.*") -> "box";
            default -> "";
        };
        if (shape.isEmpty()) return failure("Choose a box, cylinder, ring, or gear. Include a size such as 30 mm if needed.");
        var sizeMatch = SIZE.matcher(text);
        double size = sizeMatch.find() ? Double.parseDouble(sizeMatch.group(1)) : 30;
        if (size < 5 || size > 80) return failure("Choose a size between 5 and 80 mm.");
        String description = "Generated a " + shape + " using CPU procedural CAD.";
        if (shape.equals("box")) return write(new boolean[][] {{true}}, size, size, target, format, description);
        return save(radialMesh(shape, size), target, format, description);
    }

    private static Mesh radialMesh(String shape, double diameter) {
        int segments = 48;
        boolean gear = shape.equals("gear");
        double innerRadius = shape.equals("ring") ? 0.5 : 0.24;
        Mesh mesh = new Mesh(diameter / 2, 6);
        Point[] outer = new Point[segments];
        Point[] inner = new Point[segments];
        for (int i = 0; i < segments; i++) {
            double angle = 2 * Math.PI * i / segments;
            double radius = gear && (i % 4 == 0 || i % 4 == 3) ? 0.82 : 1;
            outer[i] = new Point(radius * Math.cos(angle), radius * Math.sin(angle), 0);
            inner[i] = new Point(innerRadius * Math.cos(angle), innerRadius * Math.sin(angle), 0);
        }
        Point center = new Point(0, 0, 0);
        for (int i = 0; i < segments; i++) {
            int next = (i + 1) % segments;
            Point a = outer[i], b = outer[next];
            mesh.wall(a, b);
            if (shape.equals("cylinder")) {
                mesh.triangle(center.top(), a.top(), b.top());
                mesh.triangle(center, b, a);
            } else {
                Point c = inner[next], d = inner[i];
                mesh.quad(a.top(), b.top(), c.top(), d.top());
                mesh.quad(d, c, b, a);
                mesh.wall(c, d);
            }
        }
        return mesh;
    }

    static Map<String, Object> image(MultipartFile file, Path target, String format) {
        if (file == null || file.isEmpty() || file.getSize() > 2_000_000) return failure("Upload a PNG or JPEG image under 2 MB.");
        try (var source = file.getInputStream(); var input = ImageIO.createImageInputStream(source)) {
            if (input == null) return failure("The image could not be opened.");
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) return failure("Upload a PNG or JPEG image.");
            var reader = readers.next();
            try {
                String type = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!List.of("png", "jpeg", "jpg").contains(type)) return failure("Upload a PNG or JPEG image.");
                reader.setInput(input, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width > 4096 || height > 4096 || (long) width * height > 12_000_000) {
                    return failure("Use an image up to 4096 pixels per side and 12 megapixels.");
                }
                int stride = Math.max(1, (Math.max(width, height) + GRID - 1) / GRID);
                var options = reader.getDefaultReadParam();
                options.setSourceSubsampling(stride, stride, 0, 0);
                BufferedImage image = reader.read(0, options);
                int background = image.getRGB(0, 0);
                boolean transparent = (background >>> 24) < 128;
                boolean[][] mask = new boolean[image.getHeight()][image.getWidth()];
                for (int y = 0; y < image.getHeight(); y++) {
                    for (int x = 0; x < image.getWidth(); x++) {
                        int pixel = image.getRGB(x, y);
                        mask[image.getHeight() - 1 - y][x] = (pixel >>> 24) >= 128 && (transparent || colorDistance(pixel, background) >= 90);
                    }
                }
                return write(mask, 40, 4, target, format, "Extruded the foreground silhouette of the uploaded image.");
            } finally {
                reader.dispose();
            }
        } catch (IOException | RuntimeException exception) {
            return failure("The image could not be decoded. Try a high-contrast PNG or JPEG.");
        }
    }

    private static int colorDistance(int a, int b) {
        return Math.abs((a & 255) - (b & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255))
                + Math.abs(((a >> 16) & 255) - ((b >> 16) & 255));
    }

    private static Map<String, Object> write(boolean[][] mask, double width, double height, Path target, String format, String description) {
        Mesh mesh = new Mesh(width / Math.max(mask.length, mask[0].length), height);
        for (int y = 0; y < mask.length; y++) {
            for (int x = 0; x < mask[y].length; x++) {
                if (!mask[y][x]) continue;
                Point a = new Point(x, y, 0), b = new Point(x + 1, y, 0), c = new Point(x + 1, y + 1, 0), d = new Point(x, y + 1, 0);
                mesh.quad(d, c, b, a);
                mesh.quad(a.top(), b.top(), c.top(), d.top());
                if (!filled(mask, x, y - 1)) mesh.wall(a, b);
                if (!filled(mask, x + 1, y)) mesh.wall(b, c);
                if (!filled(mask, x, y + 1)) mesh.wall(c, d);
                if (!filled(mask, x - 1, y)) mesh.wall(d, a);
            }
        }
        if (mesh.faces.isEmpty()) return failure("No foreground silhouette was found. Use a contrasting background or a transparent PNG.");
        return save(mesh, target, format, description);
    }

    private static Map<String, Object> save(Mesh mesh, Path target, String format, String description) {
        try {
            if ("stl".equalsIgnoreCase(format)) mesh.writeStl(target);
            else mesh.writeObj(target);
            return Map.of("success", true, "generation_method", "procedural_cad", "metadata_description", "[PROCEDURAL CAD] " + description);
        } catch (IOException exception) {
            return failure("The generated mesh could not be saved.");
        }
    }

    private static boolean filled(boolean[][] mask, int x, int y) {
        return y >= 0 && y < mask.length && x >= 0 && x < mask[y].length && mask[y][x];
    }

    private static Map<String, Object> failure(String message) {
        return Map.of("success", false, "error", message);
    }

    private record Point(double x, double y, int z) {
        Point top() { return new Point(x, y, 1); }
    }

    private static final class Mesh {
        final Map<Point, Integer> points = new LinkedHashMap<>();
        final List<int[]> faces = new ArrayList<>();
        final double scale;
        final double height;

        Mesh(double scale, double height) { this.scale = scale; this.height = height; }

        int index(Point point) { return points.computeIfAbsent(point, ignored -> points.size()); }
        void triangle(Point a, Point b, Point c) { faces.add(new int[] {index(a), index(b), index(c)}); }

        void quad(Point a, Point b, Point c, Point d) {
            int first = index(a), next = index(b), third = index(c), fourth = index(d);
            faces.add(new int[] { first, next, third });
            faces.add(new int[] { first, third, fourth });
        }

        void wall(Point a, Point b) { quad(a, b, b.top(), a.top()); }

        void writeObj(Path target) throws IOException {
            try (var out = Files.newBufferedWriter(target)) {
                for (Point point : points.keySet()) {
                    out.write("v " + point.x * scale + " " + point.y * scale + " " + point.z * height + "\n");
                }
                for (int[] face : faces) {
                    out.write("f " + (face[0] + 1) + " " + (face[1] + 1) + " " + (face[2] + 1) + "\n");
                }
            }
        }

        void writeStl(Path target) throws IOException {
            var vertices = List.copyOf(points.keySet());
            try (var out = Files.newOutputStream(target)) {
                out.write(ByteBuffer.allocate(84).order(ByteOrder.LITTLE_ENDIAN).position(80).putInt(faces.size()).array());
                var triangle = ByteBuffer.allocate(50).order(ByteOrder.LITTLE_ENDIAN);
                for (int[] face : faces) {
                    triangle.clear();
                    triangle.position(12); // A zero normal lets readers derive it from the face winding.
                    for (int index : face) {
                        Point point = vertices.get(index);
                        triangle.putFloat((float) (point.x * scale)).putFloat((float) (point.y * scale)).putFloat((float) (point.z * height));
                    }
                    out.write(triangle.putShort((short) 0).array());
                }
            }
        }
    }
}
