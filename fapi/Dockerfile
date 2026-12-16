FROM php:8.3-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev libonig-dev \
    && docker-php-ext-install pdo_pgsql mbstring \
    && a2enmod rewrite headers \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /var/www/fapi
COPY public/ /var/www/fapi/public/
COPY config.runtime.php /var/www/fapi/config.runtime.php
COPY database/ /var/www/fapi/database/
COPY start.sh /usr/local/bin/fastmoon-start
RUN chmod +x /usr/local/bin/fastmoon-start \
    && sed -ri 's/Listen 80/Listen 10000/' /etc/apache2/ports.conf \
    && sed -ri 's/<VirtualHost \*:80>/<VirtualHost *:10000>/' /etc/apache2/sites-available/000-default.conf \
    && sed -ri 's!/var/www/html!/var/www/fapi/public!g' /etc/apache2/sites-available/000-default.conf \
    && printf '<Directory /var/www/fapi/public>\n    AllowOverride All\n    Require all granted\n</Directory>\n' > /etc/apache2/conf-available/fastmoon.conf \
    && a2enconf fastmoon

EXPOSE 10000
CMD ["/usr/local/bin/fastmoon-start"]
