# The newsroom (Strapi) at harnesslink.com/cms/. Included by harnesslink.com
# before the switch (xcloud-conf/harnesslink.com/server/95-newsroom.conf) and
# after it (migration/cutover/harnesslink.com.conf). Installed as /etc/nginx/hl-newsroom.inc.
location = /cms { return 301 /cms/admin/; }
location ^~ /cms/ {
    proxy_pass http://127.0.0.1:1337/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
    client_max_body_size 100m;
    proxy_read_timeout 120s;
}
# The data API is for the site itself (which reads it inside the server) and for
# tools with an API key. Without a key anyone could ask for huge lists and stall
# the newsroom. Emailed stories carry their own secret.
location = /cms/api/email-intake { include /etc/nginx/hl-newsroom-proxy.inc; }
location ^~ /cms/api/ {
    if ($http_authorization = "") { return 403; }
    include /etc/nginx/hl-newsroom-proxy.inc;
}
