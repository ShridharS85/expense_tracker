# ================================
# BUILD STAGE
# ================================

# Use Node.js to build the React application
FROM node:24-alpine AS build

# Set the working directory
WORKDIR /app

# Copy package files first so Docker can reuse the dependency cache when only the React source code changes
COPY package*.json ./

# Install dependencies from package-lock.json
RUN npm ci

# Copy all frontend project files
COPY . .

# Build the production files into the dist folder
RUN npm run build


# ================================
# RUNTIME STAGE
# ================================

# After npm run build, React generates static files in the dist/ folder, including HTML, CSS, JavaScript, and images.
# NGINX serves the static files from dist/ (HTML, CSS, JavaScript, images) on port 80
# It is a lightweight production server, so the Vite development server is not needed

FROM nginx:alpine

# Copy the built files from the build stage to NGINX
COPY --from=build /app/dist /usr/share/nginx/html

# Copy custom NGINX configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Document the frontend port
EXPOSE 80

# Start the NGINX server in the foreground
CMD ["nginx", "-g", "daemon off;"]