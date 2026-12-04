docker exec warehouse-management-system-backend-1 python -c "
import os
import psycopg2
from urllib.parse import urlparse, unquote

url = urlparse(os.environ['DATABASE_URL'].replace('postgresql+psycopg2://', 'postgresql://'))

conn = psycopg2.connect(
    host=url.hostname,
    port=url.port or 5432,
    user=unquote(url.username),
    password=unquote(url.password),
    dbname=url.path.lstrip('/'),
    connect_timeout=5
)

print('DATABASE CONNECTION SUCCESSFUL')
print('Database:', conn.info.dbname)
conn.close()
"