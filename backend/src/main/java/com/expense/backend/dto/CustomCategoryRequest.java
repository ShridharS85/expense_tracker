package com.expense.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class CustomCategoryRequest {

    @NotBlank
    @Size(max = 24)
    private String name;

    @NotBlank
    @Pattern(regexp = "(?i)expense|income")
    private String type;

    @NotBlank
    @Pattern(regexp = "#[0-9A-Fa-f]{6}")
    private String color;

    @NotBlank
    @Pattern(regexp = "#[0-9A-Fa-f]{6}")
    private String soft;

    @NotBlank
    @Pattern(regexp = "tag|cart|paw|plane|dumbbell|gift|book|home")
    private String icon;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }

    public String getSoft() { return soft; }
    public void setSoft(String soft) { this.soft = soft; }

    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }
}