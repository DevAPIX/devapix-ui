FROM nginx:alpine

# Copy pre-built assets (run: npm run build locally first)
COPY dist /usr/share/nginx/html

# Copy custom nginx config (SPA routing + API proxy to gateway)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
