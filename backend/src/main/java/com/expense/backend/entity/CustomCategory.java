package com.expense.backend.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(
        name = "custom_categories",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_custom_category_user_normalized_name",
                columnNames = {"user_id", "normalized_name"}))
public class CustomCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 24)
    private String name;

    @Column(name = "normalized_name", nullable = false, length = 24)
    private String normalizedName;

    @Column(nullable = false, length = 8)
    private String type;

    @Column(nullable = false, length = 7)
    private String color;

    @Column(nullable = false, length = 7)
    private String soft;

    @Column(nullable = false, length = 16)
    private String icon;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getNormalizedName() { return normalizedName; }
    public void setNormalizedName(String normalizedName) { this.normalizedName = normalizedName; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }

    public String getSoft() { return soft; }
    public void setSoft(String soft) { this.soft = soft; }

    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }

    @JsonIgnore
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
}