using System.Text.Json;
using HeatBalance.IoTService.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace HeatBalance.IoTService.Data;

public sealed class IoTDbContext : DbContext
{
    public IoTDbContext(DbContextOptions<IoTDbContext> options) : base(options)
    {
    }

    public DbSet<IoTDevice> Devices => Set<IoTDevice>();
    public DbSet<TelemetryLog> TelemetryLogs => Set<TelemetryLog>();
    public DbSet<DeviceGroup> DeviceGroups => Set<DeviceGroup>();
    public DbSet<GroupTelemetryLog> GroupTelemetryLogs => Set<GroupTelemetryLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<IoTDevice>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.AccessToken).IsUnique();
            entity.Property(e => e.Name).IsRequired().HasMaxLength(200);
        });

        modelBuilder.Entity<TelemetryLog>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.DeviceId, e.Timestamp });
            entity.Property(e => e.PayloadJson).IsRequired();
            entity.Property(e => e.Status).HasConversion<string>();
        });

        modelBuilder.Entity<DeviceGroup>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(200);
            entity.Property(e => e.DeviceIds)
                .HasConversion(
                    v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
                    v => JsonSerializer.Deserialize<List<Guid>>(v, (JsonSerializerOptions?)null) ?? new List<Guid>()
                );
        });

        modelBuilder.Entity<GroupTelemetryLog>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.MergedPayloadJson).IsRequired();
            entity.Property(e => e.Status).HasConversion<string>();
        });
    }
}
