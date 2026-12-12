package com.expense.backend.service;


import com.expense.backend.dto.*;
import com.expense.backend.entity.User;
import com.expense.backend.repository.ExpenseRepository;
import com.expense.backend.repository.IncomeRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class DashboardService {

    private final IncomeRepository incomeRepository;
    private final ExpenseRepository expenseRepository;

    public DashboardService(IncomeRepository incomeRepository, ExpenseRepository expenseRepository) {
        this.incomeRepository = incomeRepository;
        this.expenseRepository = expenseRepository;
    }

    public DashboardResponse getDashboard(User user) {
        BigDecimal totalIncome = incomeRepository.getTotalByUserId(user.getId());
        BigDecimal totalExpenses = expenseRepository.getTotalByUserId(user.getId());
        BigDecimal balance = totalIncome.subtract(totalExpenses);

        return new DashboardResponse(totalIncome, totalExpenses, balance);
    }

    // Returns exactly `months` entries (current month + previous months-1),
    // oldest first, with 0 for months that have no expenses.
    public List<MonthlyExpensesResponse> getMonthlyExpenses(User user, int months) {
        if (months < 1) {
            months = 1;
        }
        YearMonth firstMonth = YearMonth.now().minusMonths(months - 1);
        List<Object[]> results = expenseRepository.getMonthlyExpenses(user.getId(), firstMonth.atDay(1));

        Map<YearMonth, BigDecimal> byMonth = new HashMap<>();
        for (Object[] row : results) {
            int year = ((Number) row[0]).intValue();
            int month = ((Number) row[1]).intValue();
            BigDecimal amount = (BigDecimal) row[2];
            byMonth.put(YearMonth.of(year, month), amount);
        }

        String[] monthNames = {"January", "February", "March", "April", "May", "June",
                "July", "August", "September", "October", "November", "December"};

        List<MonthlyExpensesResponse> response = new ArrayList<>();
        for (int i = 0; i < months; i++) {
            YearMonth ym = firstMonth.plusMonths(i);
            String label = monthNames[ym.getMonthValue() - 1] + " " + ym.getYear();
            response.add(new MonthlyExpensesResponse(
                    label, byMonth.getOrDefault(ym, BigDecimal.ZERO)));
        }

        return response;
    }

    public List<CategoryDistributionResponse> getCategoryDistribution(User user) {
        return getCategoryDistribution(user, null, null);
    }

    // Optional date range (both must be present, otherwise all time).
    // Category is now a String column (was an enum), so no Enum cast.
    public List<CategoryDistributionResponse> getCategoryDistribution(User user, LocalDate startDate, LocalDate endDate) {
        List<Object[]> results;
        if (startDate != null && endDate != null) {
            results = expenseRepository.getCategoryDistribution(user.getId(), startDate, endDate);
        } else {
            results = expenseRepository.getCategoryDistribution(user.getId());
        }

        List<CategoryDistributionResponse> response = new ArrayList<>();
        for (Object[] row : results) {
            String category = row[0] == null ? "OTHER" : row[0].toString();
            BigDecimal amount = (BigDecimal) row[1];
            response.add(new CategoryDistributionResponse(category, amount));
        }

        return response;
    }

    // Last `days` days (today + previous days-1), oldest first, with 0 for
    // days that have no expenses.
    public List<DailySpendingResponse> getDailySpending(User user, int days) {
        if (days < 1) {
            days = 1;
        }
        LocalDate endDate = LocalDate.now();
        LocalDate startDate = endDate.minusDays(days - 1);
        return getDailySpending(user, startDate, endDate);
    }

    // Every day in [startDate, endDate] inclusive, oldest first, with 0 for
    // days that have no expenses. Caller must supply both dates.
    public List<DailySpendingResponse> getDailySpending(User user, LocalDate startDate, LocalDate endDate) {
        List<Object[]> results = expenseRepository.getDailySpending(user.getId(), startDate, endDate);

        Map<LocalDate, BigDecimal> byDate = new HashMap<>();
        for (Object[] row : results) {
            LocalDate date = (LocalDate) row[0];
            BigDecimal amount = (BigDecimal) row[1];
            byDate.put(date, amount);
        }

        List<DailySpendingResponse> response = new ArrayList<>();
        for (LocalDate date = startDate; !date.isAfter(endDate); date = date.plusDays(1)) {
            response.add(new DailySpendingResponse(
                    date.toString(), byDate.getOrDefault(date, BigDecimal.ZERO)));
        }

        return response;
    }
}
