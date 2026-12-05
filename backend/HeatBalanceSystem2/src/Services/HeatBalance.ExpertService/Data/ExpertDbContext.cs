using Microsoft.EntityFrameworkCore;

namespace HeatBalance.ExpertService.Data;

public sealed class ExpertDbContext : DbContext
{
    public ExpertDbContext(DbContextOptions<ExpertDbContext> options) : base(options)
    {
    }

    public DbSet<ExpertProfileEntity> Profiles => Set<ExpertProfileEntity>();
    public DbSet<ExpertQuestionEntity> Questions => Set<ExpertQuestionEntity>();
    public DbSet<ExpertGraphEdgeEntity> GraphEdges => Set<ExpertGraphEdgeEntity>();
    public DbSet<ExpertRuleEntity> Rules => Set<ExpertRuleEntity>();
    public DbSet<ExpertBalanceArticleEntity> BalanceArticles => Set<ExpertBalanceArticleEntity>();
    public DbSet<ExpertFurnaceCatalogEntity> FurnaceCatalog => Set<ExpertFurnaceCatalogEntity>();
    public DbSet<ExpertConsultationEntity> Consultations => Set<ExpertConsultationEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<ExpertProfileEntity>(entity =>
        {
            entity.ToTable("expert_profiles");
            entity.HasKey(x => x.Code);
            entity.Property(x => x.Code).ValueGeneratedNever();
            entity.HasIndex(x => new { x.FurnaceKey, x.Node2Code, x.Level2Answer, x.Level3Answer });
        });

        modelBuilder.Entity<ExpertQuestionEntity>(entity =>
        {
            entity.ToTable("expert_questions");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).ValueGeneratedNever();
            entity.HasIndex(x => new { x.Level, x.NodeCode });
        });

        modelBuilder.Entity<ExpertGraphEdgeEntity>(entity =>
        {
            entity.ToTable("expert_graph_edges");
            entity.HasKey(x => x.EdgeCode);
        });

        modelBuilder.Entity<ExpertRuleEntity>(entity =>
        {
            entity.ToTable("expert_rules");
            entity.HasKey(x => x.RuleCode);
        });

        modelBuilder.Entity<ExpertBalanceArticleEntity>(entity =>
        {
            entity.ToTable("expert_balance_articles");
            entity.HasKey(x => x.Code);
        });

        modelBuilder.Entity<ExpertFurnaceCatalogEntity>(entity =>
        {
            entity.ToTable("expert_furnace_catalog");
            entity.HasKey(x => x.Code);
        });

        modelBuilder.Entity<ExpertConsultationEntity>(entity =>
        {
            entity.ToTable("expert_consultations");
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => new { x.UserId, x.CreatedAt });
        });
    }
}
