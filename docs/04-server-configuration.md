# Server Configuration & Justification (ABC Private Limited)

## 1. VPS Sizing
- **Compute:** 2 vCPU, 4 GB RAM, 50 GB NVMe SSD (Ubuntu 24.04 LTS)
- **Runtime:** Node.js 22 LTS managed by **PM2** (`pm2 start dist/server.js --name fams-api`)
- **Database:** MySQL 8.0 with `innodb_buffer_pool_size = 1G`

**Justification:**
- **2 vCPU / 4 GB RAM:** FAMS is an internal finance application for ABC Private Limited with low-to-moderate concurrent users (Admin, Finance Manager, Finance Executive). Two vCPUs comfortably handle API requests, depreciation schedule calculations, and PDF/CSV report generation without CPU contention.
- **50 GB NVMe SSD:** Provides fast random I/O for MySQL queries and enough storage for the OS, application builds, logs, and rolling daily database backups.
- **`innodb_buffer_pool_size = 1G`:** Allocates 25% of total RAM to MySQL's InnoDB buffer pool so frequently accessed asset and schedule records stay in memory, while leaving ~3 GB for Node.js, Nginx, and Ubuntu.
- **PM2:** Keeps the Express API running continuously, automatically restarts it on crashes, and supports zero-downtime reloads.

## 2. Nginx Reverse Proxy (`/etc/nginx/sites-available/fams`)
```nginx
server {
    listen 80;
    server_name fams.abcprivatelimited.com;

    root /var/www/fams/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

**Justification:**
- Serving the static React (`frontend/dist`) build directly through Nginx offloads static asset delivery from Node.js.
- Proxying `/api/` to `127.0.0.1:5000` keeps the backend port closed to the public internet and avoids CORS issues by serving frontend and API under the same origin.

## 3. Automated Daily `mysqldump` Backup Cron
```bash
# Run daily at 02:00 AM IST
0 2 * * * mysqldump -u fams_backup -p"$MYSQL_BACKUP_PASS" fams_db | gzip > /var/backups/fams/fams_$(date +\%F).sql.gz
```

**Justification:**
- Scheduling at 02:00 AM IST avoids peak business hours.
- Compressing with `gzip` reduces disk usage, and using a dedicated read-only `fams_backup` MySQL user follows least-privilege principles.

## 4. Security & HTTPS
- **Firewall (UFW):** Allow only SSH (`22`), HTTP (`80`), and HTTPS (`443`); keep MySQL (`3306`) and Node.js (`5000`) bound to `127.0.0.1`.
- **SSL/TLS:** Use Let's Encrypt (`certbot --nginx`) to enforce HTTPS and encrypt JWT tokens and financial data in transit.
