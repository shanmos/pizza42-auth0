const express = require("express");
const cors = require("cors");
const { auth, requiredScopes } = require("express-oauth2-jwt-bearer");
const { ManagementClient } = require("auth0");
require("dotenv").config();

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json());

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE,
  issuerBaseURL: `https://${process.env.AUTH0_DOMAIN}`,
  tokenSigningAlg: "RS256",
});

const management = new ManagementClient({
  domain: process.env.AUTH0_DOMAIN,
  clientId: process.env.AUTH0_MGMT_CLIENT_ID,
  clientSecret: process.env.AUTH0_MGMT_CLIENT_SECRET,
});

// GET /api/orders
app.get(
  "/api/orders",
  checkJwt,
  requiredScopes("read:orders"),
  async (req, res) => {
    try {
      const userId = req.auth.payload.sub;
      const user = await management.users.get({ id: userId });
      const orders = user.data?.app_metadata?.orders || [];
      res.json({ orders });
    } catch (err) {
      console.error("GET /api/orders error:", err);
      res.status(500).json({ message: "Failed to retrieve orders" });
    }
  }
);

// POST /api/orders
app.post(
  "/api/orders",
  checkJwt,
  requiredScopes("write:orders"),
  async (req, res) => {
    try {
      const userId = req.auth.payload.sub;
      const newOrder = {
        ...req.body,
        orderId: `ORD-${Date.now()}`,
        timestamp: new Date().toISOString(),
      };

      const user = await management.users.get({ id: userId });
      const existingOrders = user.data?.app_metadata?.orders || [];
      const updatedOrders = [newOrder, ...existingOrders].slice(0, 50);

      await management.users.update(
        { id: userId },
        { app_metadata: { orders: updatedOrders } }
      );

      res.json({ success: true, order: newOrder });
    } catch (err) {
      console.error("POST /api/orders error:", err);
      res.status(500).json({ message: "Failed to save order" });
    }
  }
);

// Health check
app.get("/health", (req, res) => res.json({ status: "ok" }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Pizza 42 API running on port ${PORT}`));