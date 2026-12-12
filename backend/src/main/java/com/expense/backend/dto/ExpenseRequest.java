package com.expense.backend.dto;


import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

public class ExpenseRequest {

    @NotBlank(message = "Description is required")
    private String description;

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.01", message = "Amount must be greater than 0")
    @Digits(integer = 8, fraction = 2, message = "Amount cannot exceed 99,999,999.99")
    private BigDecimal amount;

    // Optional: blank/missing defaults to "OTHER" in ExpenseService.
    // Built-ins: FOOD, TRAVEL, SHOPPING, BILLS, HEALTH, ENTERTAINMENT,
    // EDUCATION, OTHER; custom names are stored as entered (trimmed).
    private String category;

    // Optional: "Bank account" | "Cash wallet" | "Credit card" | "UPI".
    // Blank/missing is stored as null.
    private String paymentMethod;

    @NotNull(message = "Date is required")
    private LocalDate date;

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }

    public LocalDate getDate() { return date; }
    public void setDate(LocalDate date) { this.date = date; }
}
