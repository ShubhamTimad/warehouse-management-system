def required_field(value: str | None, field_name: str) -> str:
    if value is None:
        raise ValueError(f"{field_name} is required")

    value = str(value).strip()

    if not value:
        raise ValueError(f"{field_name} is required")

    return value


def normalize_code(value: str) -> str:
    return value.strip().upper()


def normalize_name(value: str) -> str:
    return value.strip()


def max_length(
    value: str,
    field_name: str,
    length: int,
) -> str:
    if len(value) > length:
        raise ValueError(
            f"{field_name} exceeds max length {length}"
        )

    return value