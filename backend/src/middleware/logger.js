const morgan = require('morgan');
const fs = require('fs');
const path = require('path');

// Buat folder logs kalau belum ada
const logDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

// Stream ke file logs/access.log
const accessLogStream = fs.createWriteStream(
  path.join(logDir, 'access.log'),
  { flags: 'a' } // append
);

// Format custom: method, url, status, response time, IP
const logFormat = ':date[iso] :method :url :status :response-time ms - IP::remote-addr - :user-agent';

// Log ke console (dev) + file (production)
const consoleLogger = morgan('dev');
const fileLogger = morgan(logFormat, { stream: accessLogStream });

const logger = (req, res, next) => {
  consoleLogger(req, res, () => {
    fileLogger(req, res, next);
  });
};

module.exports = logger;
