# Installed as /etc/nginx/hl-newsroom-proxy.inc; used by hl-newsroom.inc and the staging site.
rewrite ^/cms/(.*)$ /$1 break;
proxy_pass http://127.0.0.1:1337;
proxy_http_version 1.1;
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-Host $host;
client_max_body_size 100m;
proxy_read_timeout 120s;
