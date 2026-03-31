import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import * as paypal from "@paypal/checkout-server-sdk";
// @ts-ignore
const paypalClient = (paypal.default || paypal) as any;
import "dotenv/config";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import firebaseConfig from "./firebase-applet-config.json" assert { type: "json" };

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: firebaseConfig.projectId
  });
}
const db = getFirestore(firebaseConfig.firestoreDatabaseId);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  console.log(`Starting server in ${process.env.NODE_ENV || 'development'} mode`);

  // 1. Basic Middleware
  app.use(cors());
  app.use(express.json());

  // 2. Logger
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });

  // PayPal Configuration
  const clientId = process.env.VITE_PAYPAL_CLIENT_ID || "AUfgvRMrY29eaOPM1CijdZRFkwUnhA9LqURSd0XBXILGjIIN8NDUItknyHKiOj-3WB9n8jmUFpOn3sC7";
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET || "";
  const paypalMode = (process.env.PAYPAL_MODE || "sandbox").toLowerCase();

  // Set up PayPal environment - Prioritize PAYPAL_MODE
  const isProduction = paypalMode === "live";
  
  console.log(`[PayPal] Initializing in ${isProduction ? 'LIVE' : 'SANDBOX'} mode`);
  if (clientId.startsWith("AUfgvRMrY29eaOPM1CijdZRFkwUnhA9LqURSd0XBXILGjIIN8NDUItknyHKiOj-3WB9n8jmUFpOn3sC7")) {
    console.warn("[PayPal] Using DEFAULT Client ID. Ensure VITE_PAYPAL_CLIENT_ID is correctly named in Secrets.");
  }

  const environment = isProduction
    ? new paypalClient.core.LiveEnvironment(clientId, clientSecret)
    : new paypalClient.core.SandboxEnvironment(clientId, clientSecret);
  const client = new paypalClient.core.PayPalHttpClient(environment);

  // 3. Explicit API Routes (Directly on app for maximum matching reliability)
  
  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", env: process.env.NODE_ENV || 'development', timestamp: new Date().toISOString() });
  });

  // PayPal Status Check
  app.get("/api/paypal/status", (req, res) => {
    res.json({ 
      clientId: clientId,
      hasSecret: !!clientSecret,
      mode: isProduction ? "live" : "sandbox"
    });
  });

  // Create PayPal Order
  app.post("/api/paypal/create-order", async (req, res) => {
    console.log("Creating PayPal order...", req.body);
    try {
      const { amount, description } = req.body;
      
      if (!amount || isNaN(Number(amount))) {
        return res.status(400).json({ error: "Invalid amount provided" });
      }

      if (!clientSecret) {
        return res.status(500).json({ 
          error: "PayPal Client Secret is missing. Please set PAYPAL_CLIENT_SECRET in the app settings." 
        });
      }

      const request = new paypalClient.orders.OrdersCreateRequest();
      request.prefer("return=representation");
      request.requestBody({
        intent: "CAPTURE",
        purchase_units: [
          {
            amount: {
              currency_code: "USD",
              value: Number(amount).toFixed(2),
            },
            description: description || "Digital Product Purchase",
          },
        ],
      });

      const order = await client.execute(request);
      console.log("Order created successfully:", order.result.id);
      res.json({ id: order.result.id });
    } catch (err: any) {
      console.error("PayPal Create Order Error:", err);
      
      // Handle specific PayPal authentication errors
      if (err.message && err.message.includes("invalid_client")) {
        return res.status(401).json({ 
          error: `PayPal Authentication Failed. Using Client ID starting with: ${clientId.substring(0, 5)}... in ${paypalMode.toUpperCase()} mode. Please verify that your VITE_PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET match each other and the mode.` 
        });
      }
      
      res.status(500).json({ error: err.message || "Failed to create PayPal order" });
    }
  });

  // Capture PayPal Order
  app.post("/api/paypal/capture-order", async (req, res) => {
    console.log("Capturing PayPal order...", req.body);
    try {
      const { orderID, productId } = req.body;
      
      if (!orderID) {
        return res.status(400).json({ error: "Order ID is required" });
      }
      
      const request = new paypalClient.orders.OrdersCaptureRequest(orderID);
      request.requestBody({});

      const capture = await client.execute(request);
      console.log("Order captured successfully:", capture.result.id, "Status:", capture.result.status);
      
      if (capture.result.status === "COMPLETED") {
        let accountData = "";
        
        // Fetch private account data if productId is provided
        if (productId) {
          try {
            const secretDoc = await db.collection('product_secrets').doc(productId).get();
            if (secretDoc.exists) {
              accountData = secretDoc.data()?.accountData || "";
            }
          } catch (dbErr) {
            console.error("Error fetching account data from Firestore Admin:", dbErr);
          }
        }
        
        res.json({ 
          status: "COMPLETED", 
          id: capture.result.id,
          accountData: accountData 
        });
      } else {
        res.status(400).json({ error: `Payment status: ${capture.result.status}` });
      }
    } catch (err: any) {
      console.error("PayPal Capture Order Error:", err);

      // Handle specific PayPal authentication errors
      if (err.message && err.message.includes("invalid_client")) {
        return res.status(401).json({ 
          error: `PayPal Authentication Failed. Using Client ID starting with: ${clientId.substring(0, 5)}... in ${paypalMode.toUpperCase()} mode. Please verify that your VITE_PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET match each other and the mode.` 
        });
      }

      res.status(500).json({ error: err.message || "Failed to capture PayPal order" });
    }
  });

  // 4. API 404 Handler (Catch-all for any other /api/* requests)
  app.all("/api/*", (req, res) => {
    console.warn(`API 404: ${req.method} ${req.path}`);
    res.status(404).json({ error: `API route not found: ${req.method} ${req.path}` });
  });

  // 5. Global Error Handler for API
  app.use("/api/*", (err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("Global API Error:", err);
    res.status(err.status || 500).json({ error: err.message || "Internal Server Error" });
  });

  // 6. Frontend Serving (Vite or Static)
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
