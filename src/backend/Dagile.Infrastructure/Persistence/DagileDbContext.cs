using Dagile.Domain;
using Microsoft.EntityFrameworkCore;

namespace Dagile.Infrastructure.Persistence;

public sealed class DagileDbContext : DbContext
{
    public DagileDbContext(DbContextOptions<DagileDbContext> options)
        : base(options)
    {
    }

    public DbSet<AgendaNote> AgendaNotes => Set<AgendaNote>();

    public DbSet<AgendaTag> AgendaTags => Set<AgendaTag>();

    [DbFunction("normalize", IsBuiltIn = true)]
    public static string NormalizeText(string text) => throw new NotSupportedException();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var note = modelBuilder.Entity<AgendaNote>();
        var tag = modelBuilder.Entity<AgendaTag>();

        note.ToTable("agenda_notes");
        note.HasKey(x => x.Id);
        note.HasIndex(x => x.NoteDate);
        note.Property(x => x.Version).IsConcurrencyToken().HasDefaultValueSql("gen_random_uuid()");
        note.Property(x => x.NoteDate).HasColumnType("date");
        note.Property(x => x.SortOrder).HasDefaultValue(0);
        note.Property(x => x.Title).HasMaxLength(200).IsRequired();
        note.Property(x => x.Content).HasColumnType("text").IsRequired();
        note.Property(x => x.CreatedAt).HasColumnType("timestamptz");
        note.Property(x => x.UpdatedAt).HasColumnType("timestamptz");

        tag.ToTable("agenda_tags");
        tag.HasKey(x => x.Id);
        tag.Property(x => x.Name).HasMaxLength(100).IsRequired();
        tag.Property<string>("NameKey").HasComputedColumnSql(
            """lower(translate(normalize(btrim("Name")), 'İı', 'ii') COLLATE "und-x-icu")""", stored: true);
        tag.Property(x => x.Color).HasMaxLength(32).IsRequired();

        note.HasMany(x => x.Tags)
            .WithMany(x => x.Notes)
            .UsingEntity<Dictionary<string, object>>(
                "agenda_note_tags",
                join => join.HasOne<AgendaTag>().WithMany().HasForeignKey("TagId").OnDelete(DeleteBehavior.Cascade),
                join => join.HasOne<AgendaNote>().WithMany().HasForeignKey("NoteId").OnDelete(DeleteBehavior.Cascade),
                join =>
                {
                    join.ToTable("agenda_note_tags");
                    join.HasKey("NoteId", "TagId");
                });

        base.OnModelCreating(modelBuilder);
    }
}