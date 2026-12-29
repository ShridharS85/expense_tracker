package com.expense.backend.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public class SyncChange {
    private String type;
    private String clientId;
    private Long serverId;
    private String description;
    private BigDecimal amount;
    private String category;
    private String paymentMethod;
    private LocalDate date;
    private Instant modifiedAt;
    private boolean deleted;
    private String name;
    private String categoryType;
    private String color;
    private String soft;
    private String icon;

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getClientId() { return clientId; }
    public void setClientId(String clientId) { this.clientId = clientId; }
    public Long getServerId() { return serverId; }
    public void setServerId(Long serverId) { this.serverId = serverId; }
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
    public Instant getModifiedAt() { return modifiedAt; }
    public void setModifiedAt(Instant modifiedAt) { this.modifiedAt = modifiedAt; }
    public boolean isDeleted() { return deleted; }
    public void setDeleted(boolean deleted) { this.deleted = deleted; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCategoryType() { return categoryType; }
    public void setCategoryType(String categoryType) { this.categoryType = categoryType; }
    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }
    public String getSoft() { return soft; }
    public void setSoft(String soft) { this.soft = soft; }
    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }
}
