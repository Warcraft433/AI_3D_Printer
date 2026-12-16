package com.printguard.ai;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class CpuModelGeneratorTest {
    @TempDir Path temp;

    @Test
    void exportsRealObjAndBinaryStlAndRejectsUnknownShapes() throws Exception {
        Path obj = temp.resolve("ring.obj");
        Path stl = temp.resolve("gear.stl");
        assertEquals(true, CpuModelGenerator.text("30 mm ring", obj, "obj").get("success"));
        assertEquals(384, Files.readAllLines(obj).stream().filter(line -> line.startsWith("f ")).count());
        assertEquals(true, CpuModelGenerator.text("35 mm gear", stl, "stl").get("success"));
        byte[] bytes = Files.readAllBytes(stl);
        int triangles = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).getInt(80);
        assertTrue(triangles > 100);
        assertEquals(84 + triangles * 50, bytes.length);
        assertEquals(false, CpuModelGenerator.text("animal sculpture", stl, "stl").get("success"));
    }

    @Test
    void extrudesImageForeground() throws Exception {
        BufferedImage picture = new BufferedImage(50, 50, BufferedImage.TYPE_INT_ARGB);
        for (int y = 10; y < 40; y++) for (int x = 10; x < 40; x++) picture.setRGB(x, y, 0xff222222);
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(picture, "png", bytes);
        Path obj = temp.resolve("silhouette.obj");
        var upload = new MockMultipartFile("file", "silhouette.png", "image/png", bytes.toByteArray());
        assertEquals(true, CpuModelGenerator.image(upload, obj, "obj").get("success"));
        assertTrue(Files.size(obj) > 100);
    }
}
