from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass

# Import ALL models

from modules.platform.users.model import *
from modules.platform.roles.model import *
from modules.platform.permissions.model import *
from modules.platform.org_units.model import *
from modules.platform.warehouse.model import *
from modules.platform.storage_location.model import *
from modules.platform.storage_type.model import *
from modules.platform.bin.model import *
from modules.platform.purchase_orders.model import *


from modules.platform.auth.model import *

from modules.platform.approvals.model import *

from modules.platform.features.model import *

from modules.platform.settings.model import *

from modules.platform.audit.model import *

from modules.platform.emails.model import *

from modules.platform.auth_policy.model import *
from modules.platform.mfa.model import *

from modules.platform.auth.model import *

from modules.platform.rbac_audit.model import *

from modules.platform.rbac_versioning.model import *
from modules.warehouse.model import *
from modules.warehouse.orders.model import *
from modules.warehouse.reservations.model import *
