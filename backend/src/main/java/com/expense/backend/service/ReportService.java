package com.expense.backend.service;


import com.expense.backend.entity.Expense;
import com.expense.backend.entity.Income;
import com.expense.backend.entity.User;
import com.expense.backend.repository.ExpenseRepository;
import com.expense.backend.repository.IncomeRepository;
import com.expense.backend.service.export.*;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

@Service
public class ReportService {

    private final ExpenseRepository expenseRepository;
    private final IncomeRepository incomeRepository;
    private final CsvExportService csvExportService;
    private final ExcelExportService excelExportService;
    private final PdfExportService pdfExportService;

    public ReportService(ExpenseRepository expenseRepository,
                         IncomeRepository incomeRepository,
                         CsvExportService csvExportService,
                         ExcelExportService excelExportService,
                         PdfExportService pdfExportService) {
        this.expenseRepository = expenseRepository;
        this.incomeRepository = incomeRepository;
        this.csvExportService = csvExportService;
        this.excelExportService = excelExportService;
        this.pdfExportService = pdfExportService;
    }

    public List<Expense> getExpensesForDateRange(User user, LocalDate startDate, LocalDate endDate) {
        return getExpensesForDateRange(user, startDate, endDate, null);
    }

    // category: optional case-insensitive exact match. Null, blank or "ALL"
    // means no filtering (same as the old behaviour).
    public List<Expense> getExpensesForDateRange(User user, LocalDate startDate, LocalDate endDate, String category) {
        if (!hasCategoryFilter(category)) {
            return expenseRepository.findByUserIdAndDeletedFalseAndDateBetweenOrderByDateAsc(user.getId(), startDate, endDate);
        }
        return expenseRepository.findByUserIdAndDeletedFalseAndDateBetweenAndCategoryIgnoreCaseOrderByDateAsc(
                user.getId(), startDate, endDate, category.trim());
    }

    public List<Income> getIncomeForDateRange(User user, LocalDate startDate, LocalDate endDate) {
        return getIncomeForDateRange(user, startDate, endDate, null);
    }

    // category: optional case-insensitive exact match. Null, blank or "ALL"
    // means no filtering. Rows with a null category never match a filter.
    public List<Income> getIncomeForDateRange(User user, LocalDate startDate, LocalDate endDate, String category) {
        if (!hasCategoryFilter(category)) {
            return incomeRepository.findByUserIdAndDeletedFalseAndDateBetweenOrderByDateAsc(user.getId(), startDate, endDate);
        }
        return incomeRepository.findByUserIdAndDeletedFalseAndDateBetweenAndCategoryIgnoreCaseOrderByDateAsc(
                user.getId(), startDate, endDate, category.trim());
    }

    private boolean hasCategoryFilter(String category) {
        return category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category.trim());
    }

    public void exportCsv(User user, LocalDate startDate, LocalDate endDate, String type, HttpServletResponse response) {
        exportCsv(user, startDate, endDate, type, null, response);
    }

    public void exportCsv(User user, LocalDate startDate, LocalDate endDate, String type, String category, HttpServletResponse response) {
        if ("income".equalsIgnoreCase(type)) {
            List<Income> incomes = getIncomeForDateRange(user, startDate, endDate, category);
            String filename = "income_" + startDate + "_to_" + endDate + ".csv";
            csvExportService.exportIncome(incomes, response, filename);
        } else {
            List<Expense> expenses = getExpensesForDateRange(user, startDate, endDate, category);
            String filename = "expenses_" + startDate + "_to_" + endDate + ".csv";
            csvExportService.export(expenses, response, filename);
        }
    }

    public void exportExcel(User user, LocalDate startDate, LocalDate endDate, String type, HttpServletResponse response) {
        exportExcel(user, startDate, endDate, type, null, response);
    }

    public void exportExcel(User user, LocalDate startDate, LocalDate endDate, String type, String category, HttpServletResponse response) {
        if ("income".equalsIgnoreCase(type)) {
            List<Income> incomes = getIncomeForDateRange(user, startDate, endDate, category);
            String filename = "income_" + startDate + "_to_" + endDate + ".xlsx";
            excelExportService.exportIncome(incomes, response, filename);
        } else {
            List<Expense> expenses = getExpensesForDateRange(user, startDate, endDate, category);
            String filename = "expenses_" + startDate + "_to_" + endDate + ".xlsx";
            excelExportService.export(expenses, response, filename);
        }
    }

    public void exportPdf(User user, LocalDate startDate, LocalDate endDate, String type, HttpServletResponse response) {
        exportPdf(user, startDate, endDate, type, null, response);
    }

    public void exportPdf(User user, LocalDate startDate, LocalDate endDate, String type, String category, HttpServletResponse response) {
        if ("income".equalsIgnoreCase(type)) {
            List<Income> incomes = getIncomeForDateRange(user, startDate, endDate, category);
            String filename = "income_" + startDate + "_to_" + endDate + ".pdf";
            pdfExportService.exportIncome(incomes, response, filename, user.getName());
        } else {
            List<Expense> expenses = getExpensesForDateRange(user, startDate, endDate, category);
            String filename = "expenses_" + startDate + "_to_" + endDate + ".pdf";
            pdfExportService.export(expenses, response, filename, user.getName());
        }
    }
}
