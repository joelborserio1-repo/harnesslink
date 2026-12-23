# PHP for the WordPress install behind harnesslink.com (see harnesslink.com.conf).
fastcgi_buffer_size 128k;
fastcgi_busy_buffers_size 256k;
fastcgi_buffers 4 256k;
fastcgi_pass unix:/var/run/php/php8.3-fpm-u6_harnesslink.sock;
include /etc/nginx/fastcgi_params;
fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
fastcgi_param HTTP_HOST $host;
fastcgi_param SERVER_NAME $host;
fastcgi_param HTTP_X_FORWARDED_PROTO $scheme;
fastcgi_param HTTPS $https if_not_empty;
