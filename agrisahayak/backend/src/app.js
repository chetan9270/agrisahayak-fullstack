const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const config = require('./config/env');
const openapi = require('./docs/openapi');
const { requestContext } = require('./middleware/requestContext');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');

app.use(requestContext);
app.use(helmet());
app.use(cors({ origin: config.corsOrigins.length ? config.corsOrigins : false }));
app.use(express.json({ limit: '32kb' }));

app.use('/health', require('./routes/healthRoutes'));
app.get('/api/docs.json', (req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/farms', require('./routes/farmRoutes'));
app.use('/api/schemes', require('./routes/schemeRoutes'));
app.use('/api/admin/schemes', require('./routes/adminSchemeRoutes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
