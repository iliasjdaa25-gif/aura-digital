import express from "express";
import serverless from "serverless-http";
import cors from "cors";
import * as paypal from "@paypal/checkout-server-sdk";
// @ts-ignore
const paypalClient = (paypal.default || paypal) as any;
import "dotenv/config";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import firebaseConfig from "../firebase-applet-config.json" assert { type: "json" };

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: firebaseConfig.projectId
  });
}
const db = getFirestore(firebaseConfig.firestoreDatabaseId);

const app = express();
app.use(cors());
app.use(express.json());

// PayPal Configuration
const clientId = process.env.VITE_PAYPAL_CLIENT_ID || "AUfgvRMrY29eaOPM1CijdZRFkwUnhA9LqURSd0XBXILGjIIN8NDUItknyHKiOj-3WB9n8jmUFpOn3sC7";
const clientSecret = process.env.PAYPAL_CLIENT_SECRET || "";
const paypalMode = (process.env.PAYPAL_MODE || "sandbox").toLowerCase();
const isProduction = paypalMode === "live";

const environment = isProduction
  ? new paypalClient.core.LiveEnvironment(clientId, clientSecret)
  : new paypalClient.core.SandboxEnvironment(clientId, clientSecret);
const client = new paypalClient.core.PayPalHttpClient(environment);

// API Routes
const router = express.Router();

router.get("/health", (req, res) => {
  res.json({ status: "ok", env: "netlify-functions", timestamp: new Date().toISOString() });
});

router.get("/paypal/status", (req, res) => {
  res.json({ 
    clientId: clientId,
    hasSecret: !!clientSecret,
    mode: isProduction ? "live" : "sandbox"
  });
});

router.post("/paypal/create-order", async (req, res) => {
  try {
    const { amount, description } = req.body;
    if (!amount || isNaN(Number(amount))) return res.status(400).json({ error: "Invalid amount" });
    if (!clientSecret) return res.status(500).json({ error: "PayPal Secret missing" });

    const request = new paypalClient.orders.OrdersCreateRequest();
    request.prefer("return=representation");
    request.requestBody({
      intent: "CAPTURE",
      purchase_units: [{
        amount: { currency_code: "USD", value: Number(amount).toFixed(2) },
        description: description || "Digital Product Purchase",
      }],
    });

    const order = await client.execute(request);
    res.json({ id: order.result.id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/paypal/capture-order", async (req, res) => {
  try {
    const { orderID, productId } = req.body;
    if (!orderID) return res.status(400).json({ error: "Order ID is required" });
    
    const request = new paypalClient.orders.OrdersCaptureRequest(orderID);
    request.requestBody({});
    const capture = await client.execute(request);
    
    if (capture.result.status === "COMPLETED") {
      let accountData = "";
      if (productId) {
        const secretDoc = await db.collection('product_secrets').doc(productId).get();
        if (secretDoc.exists) accountData = secretDoc.data()?.accountData || "";
      }
      res.json({ status: "COMPLETED", id: capture.result.id, accountData });
    } else {
      res.status(400).json({ error: `Payment status: ${capture.result.status}` });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.use("/.netlify/functions/api", router);

export const handler = serverless(app);
