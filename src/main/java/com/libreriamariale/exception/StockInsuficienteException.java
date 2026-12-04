package com.libreriamariale.exception;

public class StockInsuficienteException extends RuntimeException {

    private final Long productoId;
    private final String nombreProducto;
    private final int stockDisponible;

    public StockInsuficienteException(Long productoId, String nombreProducto, int stockDisponible) {
        super("Cantidad solicitada supera el stock disponible (" + stockDisponible + " unidades) para " + nombreProducto + ".");
        this.productoId = productoId;
        this.nombreProducto = nombreProducto;
        this.stockDisponible = stockDisponible;
    }

    public Long getProductoId() {
        return productoId;
    }

    public String getNombreProducto() {
        return nombreProducto;
    }

    public int getStockDisponible() {
        return stockDisponible;
    }
}
