from logging.config import fileConfig

from sqlalchemy import engine_from_config, pool

from alembic import context

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

from db.base import Base
from db.session import DATABASE_URL
from modules.platform.audit.model import AuditLog  # noqa: F401
from modules.platform.auth.model import UserSession  # noqa: F401
from modules.platform.features.model import Feature  # noqa: F401
from modules.platform.permissions.model import Permission  # noqa: F401
from modules.rbac_association import role_org_unit, role_permission, user_role  # noqa: F401
from modules.platform.roles.model import Role  # noqa: F401
from modules.platform.settings.model import Setting  # noqa: F401
from modules.platform.users.model import User  # noqa: F401
from modules.platform.warehouse.model import Warehouse  # noqa: F401
from modules.platform.org_units.model import OrgUnit  # noqa: F401
from modules.platform.storage_location.model import StorageLocation  # noqa: F401
from modules.platform.station.model import Station  # noqa: F401
from modules.platform.aisle.model import Aisle  # noqa: F401
from modules.platform.rack.model import Rack  # noqa: F401
from modules.platform.level.model import Level  # noqa: F401
from modules.platform.bin.model import Bin  # noqa: F401
from modules.platform.purchase_orders.model import PurchaseOrder  # noqa: F401
from modules.platform.approvals.model import ApprovalWorkflow  # noqa: F401
from modules.platform.emails.model import EmailTemplate  # noqa: F401
from modules.platform.auth_policy.model import AuthPolicy  # noqa: F401
from modules.platform.mfa.model import UserMfa  # noqa: F401
from modules.platform.rbac_audit.model import RbacAuditLog  # noqa: F401
from modules.platform.rbac_versioning.model import RbacCompanyPermissionVersion, RbacUserPermissionVersion  # noqa: F401
from modules.warehouse.model import *  # noqa: F401
from modules.warehouse.orders.model import *  # noqa: F401
from modules.warehouse.reservations.model import *  # noqa: F401

config.set_main_option("sqlalchemy.url", DATABASE_URL)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode.

    This configures the context with just a URL
    and not an Engine, though an Engine is acceptable
    here as well.  By skipping the Engine creation
    we don't even need a DBAPI to be available.

    Calls to context.execute() here emit the given string to the
    script output.

    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode.

    In this scenario we need to create an Engine
    and associate a connection with the context.

    """
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
