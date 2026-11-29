using Microsoft.EntityFrameworkCore;
using SmartFridge.Api.Models;

namespace SmartFridge.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<FridgeItem> FoodItems => Set<FridgeItem>();
}