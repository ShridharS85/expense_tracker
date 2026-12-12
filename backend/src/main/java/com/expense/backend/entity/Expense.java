package com.expense.backend.entity;


import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
public class Expense {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String description;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    // Plain String (not an enum) so users can create custom categories.
    // Built-ins: FOOD, TRAVEL, SHOPPING, BILLS, HEALTH, ENTERTAINMENT,
    // EDUCATION, OTHER. Custom names are stored as entered (trimmed).
    // Existing DB values (FOOD, TRAVEL, SHOPPING, BILLS, OTHER) remain valid.
    @Column(nullable = false)
    private String category;

    // Optional: "Bank account" | "Cash wallet" | "Credit card" | "UPI"
    private String paymentMethod;

    @Column(nullable = false)
    private LocalDate date;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    @JsonIgnore
    private User user;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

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

    @JsonIgnore
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
}
