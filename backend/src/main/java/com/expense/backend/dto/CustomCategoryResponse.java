package com.expense.backend.dto;

import java.time.Instant;

public class CustomCategoryResponse {
    private final Long id;
    private final String clientId;
    private final String name;
    private final String type;
    private final String color;
    private final String soft;
    private final String icon;
    private final Instant modifiedAt;

    public CustomCategoryResponse(
            Long id,
            String clientId,
            String name,
            String type,
            String color,
            String soft,
            String icon,
            Instant modifiedAt) {
        this.id = id;
        this.clientId = clientId;
        this.name = name;
        this.type = type;
        this.color = color;
        this.soft = soft;
        this.icon = icon;
        this.modifiedAt = modifiedAt;
    }

    public Long getId() { return id; }
    public String getClientId() { return clientId; }
    public String getName() { return name; }
    public String getType() { return type; }
    public String getColor() { return color; }
    public String getSoft() { return soft; }
    public String getIcon() { return icon; }
    public Instant getModifiedAt() { return modifiedAt; }
}