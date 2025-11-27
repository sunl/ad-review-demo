try:
    import structlog
    _logger = structlog.get_logger(__name__)
    STRUCTLOG_AVAILABLE = True
except ImportError:
    import logging
    _logger = logging.getLogger(__name__)
    STRUCTLOG_AVAILABLE = False

def log_info(message, **kwargs):
    """Unified info logging"""
    if STRUCTLOG_AVAILABLE:
        _logger.info(message, **kwargs)
    else:
        if kwargs:
            details = ", ".join(f"{k}={v}" for k, v in kwargs.items())
            _logger.info(f"{message} ({details})")
        else:
            _logger.info(message)

def log_warning(message, **kwargs):
    """Unified warning logging"""
    if STRUCTLOG_AVAILABLE:
        _logger.warning(message, **kwargs)
    else:
        if kwargs:
            details = ", ".join(f"{k}={v}" for k, v in kwargs.items())
            _logger.warning(f"{message} ({details})")
        else:
            _logger.warning(message)

def log_error(message, **kwargs):
    """Unified error logging"""
    if STRUCTLOG_AVAILABLE:
        _logger.error(message, **kwargs)
    else:
        if kwargs:
            details = ", ".join(f"{k}={v}" for k, v in kwargs.items())
            _logger.error(f"{message} ({details})")
        else:
            _logger.error(message)
