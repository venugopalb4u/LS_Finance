"""All screens of all modules."""
from app.modules.farm import resources as farm
from app.modules.personal import resources as personal
from app.modules.rent import resources as rent

MODULE_RESOURCES = (personal, farm, rent)
RESOURCES = [r for m in MODULE_RESOURCES for r in m.RESOURCES]
BY_KEY = {r.key: r for r in RESOURCES}
LOOKUPS = {name: sql for m in MODULE_RESOURCES for name, sql in m.LOOKUPS.items()}
