class ImportError(Exception):
    pass


class ImportValidationError(ImportError):
    pass


class TemplateGenerationError(ImportError):
    pass