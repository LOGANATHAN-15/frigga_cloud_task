import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import flagRoutes from './routes/flagRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  })
);
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'flagforge-api',
      timestamp: new Date().toISOString(),
    },
    error: null,
  });
});

app.use('/api/flags', flagRoutes);
app.use('/api/audits', auditRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
