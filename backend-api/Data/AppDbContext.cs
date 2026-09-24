using BackendApi.Models;
using Microsoft.EntityFrameworkCore;

namespace BackendApi.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Household> Households => Set<Household>();
    public DbSet<Member> Members => Set<Member>();
    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<CasualtyReport> CasualtyReports => Set<CasualtyReport>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Household>(entity =>
        {
            entity.ToTable("households");
            entity.HasKey(h => h.HouseholdId);
            entity.Property(h => h.Latitude).HasPrecision(9, 6);
            entity.Property(h => h.Longitude).HasPrecision(9, 6);
        });

        modelBuilder.Entity<Member>(entity =>
        {
            entity.ToTable("members");
            entity.HasKey(m => m.MemberId);
            entity.HasOne(m => m.Household)
                .WithMany(h => h.Members)
                .HasForeignKey(m => m.HouseholdId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Account>(entity =>
        {
            entity.ToTable("accounts");
            entity.HasKey(a => a.AccountId);
            entity.HasOne(a => a.Member)
                .WithOne()
                .HasForeignKey<Account>(a => a.MemberId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<CasualtyReport>(entity =>
        {
            entity.ToTable("casualty_reports");
            entity.HasKey(r => r.ReportId);
            entity.HasOne(r => r.Account)
                .WithMany()
                .HasForeignKey(r => r.AccountId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(r => r.Household)
                .WithMany()
                .HasForeignKey(r => r.HouseholdId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(r => r.Latitude).HasPrecision(9, 6);
            entity.Property(r => r.Longitude).HasPrecision(9, 6);
        });

        base.OnModelCreating(modelBuilder);
    }
}
