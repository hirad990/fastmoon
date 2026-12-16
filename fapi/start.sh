#!/bin/sh
set -eu
php /var/www/fapi/database/migrate.php
exec apache2-foreground
