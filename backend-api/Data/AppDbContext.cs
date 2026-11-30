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
    public DbSet<Broadcast> Broadcasts => Set<Broadcast>();
    public DbSet<Responder> Responders => Set<Responder>();
    public DbSet<PushToken> PushTokens => Set<PushToken>();
    public DbSet<MemberSafeStatus> MemberSafeStatus => Set<MemberSafeStatus>();
    public DbSet<EvacuationCenter> EvacuationCenters => Set<EvacuationCenter>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Household>(entity =>
        {
            entity.ToTable("households");
            entity.HasKey(h => h.HouseholdId);
            entity.HasIndex(h => h.Zone).HasDatabaseName("idx_households_zone");
            entity.Property(h => h.Latitude).HasPrecision(9, 6);
            entity.Property(h => h.Longitude).HasPrecision(9, 6);
        });

        modelBuilder.Entity<Member>(entity =>
        {
            entity.ToTable("members");
            entity.HasKey(m => m.MemberId);
            entity.HasIndex(m => m.HouseholdId).HasDatabaseName("idx_members_household");
            entity.HasOne(m => m.Household)
                .WithMany(h => h.Members)
                .HasForeignKey(m => m.HouseholdId)
                .OnDelete(DeleteBehavior.Restrict);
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
            entity.HasIndex(r => new { r.AccountId, r.CreatedAt }).HasDatabaseName("idx_reports_account_created");
            entity.HasIndex(r => new { r.HouseholdId, r.CreatedAt }).HasDatabaseName("idx_reports_household_created");
            entity.HasIndex(r => new { r.Status, r.CreatedAt }).HasDatabaseName("idx_reports_status_created");
            entity.HasIndex(r => new { r.Latitude, r.Longitude }).HasDatabaseName("idx_reports_location");
            entity.HasIndex(r => r.ClientSubmissionId).IsUnique()
                .HasDatabaseName("ux_reports_client_submission_id");
            entity.HasOne(r => r.Account)
                .WithMany()
                .HasForeignKey(r => r.AccountId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(r => r.Household)
                .WithMany()
                .HasForeignKey(r => r.HouseholdId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.Property(r => r.Latitude).HasPrecision(9, 6);
            entity.Property(r => r.Longitude).HasPrecision(9, 6);
        });

        modelBuilder.Entity<Responder>(entity =>
        {
            entity.ToTable("responders");
            entity.HasKey(r => r.ResponderId);
            entity.Property(r => r.Name).HasMaxLength(100);
            entity.Property(r => r.Contact).HasMaxLength(40);
        });

        modelBuilder.Entity<Broadcast>(entity =>
        {
            entity.ToTable("broadcasts");
            entity.HasKey(b => b.BroadcastId);
            entity.HasIndex(b => b.CreatedAt).HasDatabaseName("idx_broadcasts_created");
            entity.HasIndex(b => new { b.Status, b.ScheduledAt }).HasDatabaseName("idx_broadcasts_status_scheduled");
        });

        modelBuilder.Entity<PushToken>(entity =>
        {
            entity.ToTable("push_tokens");
            entity.HasKey(p => p.PushTokenId);
            entity.HasIndex(p => p.ExpoPushToken).IsUnique();
            entity.HasIndex(p => p.AccountId).HasDatabaseName("idx_push_tokens_account");
            entity.HasIndex(p => p.Purok).HasDatabaseName("idx_push_tokens_purok");
            entity.Property(p => p.ExpoPushToken).HasMaxLength(300);
            entity.Property(p => p.Purok).HasMaxLength(100);
            entity.HasOne<Account>()
                .WithMany()
                .HasForeignKey(p => p.AccountId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<MemberSafeStatus>(entity =>
        {
            entity.ToTable("member_safe_status");
            entity.HasKey(s => s.MemberId);
            entity.Property(s => s.MemberId).HasColumnName("member_id");
            entity.HasOne(s => s.VerifiedByMember)
                .WithMany()
                .HasForeignKey(s => s.VerifiedByMemberId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<EvacuationCenter>(entity =>
        {
            entity.ToTable("evacuation_centers");
            entity.HasKey(e => e.CenterId);
            entity.HasIndex(e => new { e.Latitude, e.Longitude }).HasDatabaseName("idx_evac_centers_location");
            entity.HasIndex(e => e.IsActive).HasDatabaseName("idx_evac_centers_active");
            entity.Property(e => e.Latitude).HasPrecision(9, 6);
            entity.Property(e => e.Longitude).HasPrecision(9, 6);
            entity.Property(e => e.FacilityType).HasMaxLength(40);
            entity.Property(e => e.Barangay).HasMaxLength(100);
            entity.Property(e => e.Municipality).HasMaxLength(100);
            entity.Property(e => e.ContactNumber).HasMaxLength(40);
        });

        base.OnModelCreating(modelBuilder);
    }
}
