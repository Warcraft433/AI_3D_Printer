FROM node:22-slim

WORKDIR /app

# Install dependencies
COPY frontend/package*.json ./
RUN npm ci

# Copy frontend code
COPY frontend/ .

# Expose port
EXPOSE 5173

# Start command
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
