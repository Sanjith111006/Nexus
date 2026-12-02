package com.nexus.common.error;

import com.nexus.common.ratelimit.RateLimitedException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.jdbc.CannotGetJdbcConnectionException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** Translates expected and unexpected API failures into one consistent Problem Details contract. */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger LOGGER = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final String DATABASE_RETRY_AFTER_SECONDS = "5";

    private final ApiProblemFactory problemFactory;
    private final ConstraintViolationMapper constraintViolationMapper;

    public GlobalExceptionHandler(ApiProblemFactory problemFactory, ConstraintViolationMapper constraintViolationMapper) {
        this.problemFactory = problemFactory;
        this.constraintViolationMapper = constraintViolationMapper;
    }

    @ExceptionHandler(RateLimitedException.class)
    ResponseEntity<ProblemDetail> handleRateLimited(RateLimitedException exception, HttpServletRequest request) {
        return ResponseEntity.status(exception.code().status())
                .header(HttpHeaders.RETRY_AFTER, Long.toString(exception.retryAfterSeconds()))
                .body(problemFactory.create(request, exception.code(), exception.getMessage()));
    }

    @ExceptionHandler(DomainException.class)
    ResponseEntity<ProblemDetail> handleDomainException(DomainException exception, HttpServletRequest request) {
        return ResponseEntity.status(exception.code().status())
                .body(problemFactory.create(
                        request, exception.code(), exception.getMessage(), exception.errors(), exception.details()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ProblemDetail> handleValidationException(
            MethodArgumentNotValidException exception, HttpServletRequest request) {
        List<FieldError> errors = exception.getBindingResult().getFieldErrors().stream()
                .map(this::toFieldError)
                .toList();
        return ResponseEntity.unprocessableEntity()
                .body(problemFactory.create(
                        request, ErrorCode.VALIDATION_FAILED, "One or more fields are invalid.", errors, Map.of()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, HttpMediaTypeNotSupportedException.class})
    ResponseEntity<ProblemDetail> handleUnreadableMessage(Exception exception, HttpServletRequest request) {
        return ResponseEntity.badRequest()
                .body(problemFactory.create(request, ErrorCode.MALFORMED_REQUEST, "The request body is malformed."));
    }

    @ExceptionHandler({MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class})
    ResponseEntity<ProblemDetail> handleInvalidParameter(Exception exception, HttpServletRequest request) {
        String parameter = exception instanceof MethodArgumentTypeMismatchException mismatch
                ? mismatch.getName()
                : ((MissingServletRequestParameterException) exception).getParameterName();
        return ResponseEntity.badRequest()
                .body(problemFactory.create(
                        request, ErrorCode.INVALID_PARAMETER, "The parameter '" + parameter + "' is missing or invalid."));
    }

    @ExceptionHandler({NoResourceFoundException.class, HttpRequestMethodNotSupportedException.class})
    ResponseEntity<ProblemDetail> handleUnknownEndpoint(Exception exception, HttpServletRequest request) {
        return ResponseEntity.status(ErrorCode.NOT_FOUND.status())
                .body(problemFactory.create(request, ErrorCode.NOT_FOUND, "The requested resource does not exist."));
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    ResponseEntity<ProblemDetail> handleOptimisticLock(
            ObjectOptimisticLockingFailureException exception, HttpServletRequest request) {
        return ResponseEntity.status(ErrorCode.VERSION_CONFLICT.status())
                .body(problemFactory.create(request, ErrorCode.VERSION_CONFLICT,
                        "This item was changed by someone else. Reload and try again."));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ProblemDetail> handleConstraintViolation(
            DataIntegrityViolationException exception, HttpServletRequest request) {
        ConstraintViolationMapper.MappedViolation mapped = constraintViolationMapper.map(exception);
        // API.md §4.2: a constraint reaching the handler means a service check is missing.
        LOGGER.warn("Database constraint violation reached the handler: constraint={}", mapped.constraintName());
        return ResponseEntity.status(mapped.code().status())
                .body(problemFactory.create(request, mapped.code(), mapped.detail()));
    }

    @ExceptionHandler({AccessDeniedException.class, AuthorizationDeniedException.class})
    ResponseEntity<ProblemDetail> handleAccessDenied(Exception exception, HttpServletRequest request) {
        return ResponseEntity.status(ErrorCode.FORBIDDEN.status())
                .body(problemFactory.create(request, ErrorCode.FORBIDDEN, "You are not allowed to perform this action."));
    }

    @ExceptionHandler({
        CannotGetJdbcConnectionException.class,
        CannotCreateTransactionException.class,
        DataAccessResourceFailureException.class
    })
    ResponseEntity<ProblemDetail> handleDatabaseUnavailable(Exception exception, HttpServletRequest request) {
        LOGGER.error("Database unavailable", exception);
        return ResponseEntity.status(ErrorCode.SERVICE_UNAVAILABLE.status())
                .header(HttpHeaders.RETRY_AFTER, DATABASE_RETRY_AFTER_SECONDS)
                .body(problemFactory.create(request, ErrorCode.SERVICE_UNAVAILABLE,
                        "NEXUS is temporarily unavailable. Please try again shortly."));
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ProblemDetail> handleUnexpectedException(Exception exception, HttpServletRequest request) {
        LOGGER.error("Unhandled request failure", exception);
        return ResponseEntity.internalServerError()
                .body(problemFactory.create(request, ErrorCode.INTERNAL_ERROR, exception.getMessage()));
    }

    private FieldError toFieldError(org.springframework.validation.FieldError error) {
        String message = error.getDefaultMessage() == null ? "Invalid value." : error.getDefaultMessage();
        return new FieldError(error.getField(), message);
    }
}
