# Run PrintGuard on Render Free and Vercel Hobby

The public site uses the original React and Spring Boot app. Render runs Java and PrusaSlicer. Neon stores account data, job history, and generated files. Vercel serves the static frontend. These steps use the free options listed in the [Render deployment guide](https://render.com/docs/your-first-deploy) and [Vercel Hobby plan](https://vercel.com/docs/plans/hobby).

## Deploy the backend to Render

1. Open **New → Blueprint** in Render. Select the repository and the branch containing `render.yaml`. Confirm that `printguard-api` is on **Free**.
2. Set `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, and `SPRING_DATASOURCE_PASSWORD` using the existing Neon database and role. Use the JDBC form `jdbc:postgresql://HOST/DATABASE?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory`. Set the user and password separately. Flyway applies the artifact migration at startup. On a fresh database, the existing migrations require the role names documented in the README.
3. Set `CORS_ALLOWED_ORIGINS` to your exact Vercel production origin, such as `https://printguard-example.vercel.app`. If the frontend has no URL yet, update this value after Vercel assigns one. Render generates `PRINTGUARD_JWT_SECRET`. Leave AI provider keys unset.
4. Wait for `/api/health` at the `onrender.com` URL to return `UP`.

## Deploy the frontend to Vercel

1. Import the repository and set the root directory to `frontend`. Use the Vite preset and its default `npm run build` command. The SPA rewrite is already configured.
2. Set `VITE_API_BASE_URL` to the Render HTTPS origin and `VITE_CPU_GENERATION=true` before building. The app derives the secure WebSocket URL from the API origin.
3. Verify that the production origin matches the Render CORS value. From a private window, register, generate a `30 mm box`, open the mesh preview, and slice it. Download the model and G-code after restarting the backend to verify Neon persistence.

## Free-instance behavior

Render idles the server after 15 minutes without incoming traffic. The frontend displays the startup delay while the backend wakes. The hosted backend uses one native slicer process at a time, a bounded request pool, and a restricted JVM heap. Verify memory in Render’s Metrics while generating and slicing before treating the deployment as reliable. [Render free-tier limits](https://render.com/docs/free)

CPU text generation supports boxes, cylinders, rings, and gears. Image generation extrudes the silhouette of a high-contrast PNG or JPEG. Model and G-code downloads are limited to 4 MiB per file, 24 MiB per account, and 256 MiB of file data per database. The local profile still supports Shap-E and the Python YOLO detector. Public hosting can produce and download G-code, while OctoPrint control requires a separately configured printer connection.

The hosted AI Monitoring page runs the existing Spaghetti detector on the device using single-threaded ONNX Runtime Web. Camera frames stay in the browser. Alerts are session-only, with automatic printer pauses handled by the local Python workflow. The browser model comes from `ai-model/best.pt` using an Ultralytics ONNX export with `imgsz=640 dynamic=False simplify=False opset=17`. Save the export as `frontend/src/assets/spaghetti-640.onnx`.
