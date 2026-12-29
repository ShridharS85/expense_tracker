package com.expense.backend.entity;


import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(uniqueConstraints = @UniqueConstraint(
        name = "uk_income_user_client_id", columnNames = {"user_id", "client_id"}))
public class Income {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String description;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    // Optional category (nullable). Built-ins: SALARY, FREELANCE, BUSINESS,
    // INTEREST, RENTAL, INVESTMENT, REFUND, GIFT. Custom names are stored
    // as entered (trimmed). Null for income created before this field existed.
    private String category;

    // Optional: "Bank account" | "Cash wallet" | "Credit card" | "UPI"
    private String paymentMethod;

    @Column(nullable = false)
    private LocalDate date;

    @Column(name = "client_id", length = 36)
    private String clientId;

    @Column(name = "modified_at")
    private Instant modifiedAt;

    @Column
    private boolean deleted;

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

    public String getClientId() { return clientId; }
    public void setClientId(String clientId) { this.clientId = clientId; }

    public Instant getModifiedAt() { return modifiedAt; }
    public void setModifiedAt(Instant modifiedAt) { this.modifiedAt = modifiedAt; }

    public boolean isDeleted() { return deleted; }
    public void setDeleted(boolean deleted) { this.deleted = deleted; }

    @JsonIgnore
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    @PrePersist
    void initializeSyncMetadata() {
        if (clientId == null) clientId = UUID.randomUUID().toString();
        if (modifiedAt == null) modifiedAt = Instant.now();
    }
}
