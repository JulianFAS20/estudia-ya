package com.estudiaya.common;

/** Error de regla de negocio que se devuelve al usuario como 400/409. */
public class BusinessException extends RuntimeException {
    public BusinessException(String message) {
        super(message);
    }
}
