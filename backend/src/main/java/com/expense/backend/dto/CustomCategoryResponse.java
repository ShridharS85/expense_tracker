package com.expense.backend.dto;

public class CustomCategoryResponse {
    private final Long id;
    private final String name;
    private final String type;
    private final String color;
    private final String soft;
    private final String icon;

    public CustomCategoryResponse(Long id, String name, String type, String color, String soft, String icon) {
        this.id = id;
        this.name = name;
        this.type = type;
        this.color = color;
        this.soft = soft;
        this.icon = icon;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getType() { return type; }
    public String getColor() { return color; }
    public String getSoft() { return soft; }
    public String getIcon() { return icon; }
}