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

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var note = modelBuilder.Entity<AgendaNote>();

        note.ToTable("agenda_notes");
        note.HasKey(x => x.Id);
        note.Property(x => x.NoteDate).HasColumnType("date");
        note.Property(x => x.Title).HasMaxLength(200).IsRequired();
        note.Property(x => x.Content).HasColumnType("text").IsRequired();
        note.Property(x => x.Author).HasMaxLength(120);
        note.Property(x => x.CreatedAt).HasColumnType("timestamptz");
        note.Property(x => x.UpdatedAt).HasColumnType("timestamptz");

        base.OnModelCreating(modelBuilder);
    }
}