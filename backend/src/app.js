import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import compression from 'compression';

dotenv.config();

const app = express();

// 0. HTTP Compression (Brotli + Gzip)
app.use(compression({
  threshold: 512,
  level: 6
}));

// Caching headers middleware for public read routes
app.use((req, res, next) => {
  if (req.method === 'GET') {
    if (req.path.startsWith('/api/public') || req.path.startsWith('/api/products') || req.path.startsWith('/api/categories')) {
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    }
  }
  next();
});

app.get("/", (req, res) => {
  res.send("API WORKING");
});

app.get("/products", (req, res) => {
  res.json([{ name: "Test Product" }]);
});

// 1. Security Headers Configuration
app.use(helmet());

// 2. Cross-Origin Resource Sharing with Cookie Credentials
const configuredOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(o => o.trim()).filter(Boolean)
  : [];
const allowedOrigins = new Set([
  ...configuredOrigins,
  'https://suryodayafarms.com',
  'https://www.suryodayafarms.com',
]);

if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.add('http://localhost:5173');
  allowedOrigins.add('http://127.0.0.1:5173');
}

app.use(cors({
  origin: (origin, callback) => {
    // Allow server-to-server or REST client requests with no origin
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.has(origin)) {
      return callback(null, true);
    } else {
      const corsError = new Error('Origin not allowed by CORS');
      corsError.statusCode = 403;
      return callback(corsError);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// 3. Built-in Parsing Middlewares
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser());

// 4. Rate Limiting to prevent API abuse
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'development' ? 10000 : 5000, // Relax limits in development/production testing
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests from this IP, please try again later.' }
});
app.use('/api/', limiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many authentication attempts. Please try again later.' }
});
app.use('/api/auth', authLimiter);

// 5. System Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', environment: process.env.NODE_ENV, timestamp: new Date() });
});

// --- REST Route Integrations ---
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import shiprocketRoutes from './routes/shiprocketRoutes.js';

app.use('/api/auth', authRoutes);         // Sign-in, Register, Profile, Saved Addresses
app.use('/api/products', productRoutes);     // Products catalog, reviews, category lists
app.use('/api/categories', productRoutes);   // Double-bind categories fetching
app.use('/api/cart', orderRoutes);           // Cart item CRUD
app.use('/api/wishlist', orderRoutes);       // Wishlist toggles
app.use('/api/coupons', orderRoutes);        // Coupon validate actions
app.use('/api/orders', orderRoutes);         // Order checkouts, payments, and histories
app.use('/api/admin', adminRoutes);          // Dashboard metrics and administrative edits
app.use('/api/public', publicRoutes);        // Blog chronicle lists, testimonials, contact submit
app.use('/api/support', supportRoutes);      // Order support and customer help tickets
app.use('/api/shiprocket', shiprocketRoutes); // Shiprocket Logistics APIs & Webhooks

// 6. Global Error Handling Middleware
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  console.error(`[Error Handler] ${req.method} ${req.url} - Status: ${statusCode} - Error: ${err.message}`);
  if (err.stack) {
    console.error(err.stack);
  }

  const message = statusCode >= 500 ? 'Internal Server Error' : err.message;

  res.status(statusCode).json({
    success: false,
    message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

export default app;
