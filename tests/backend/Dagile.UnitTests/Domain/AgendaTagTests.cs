using Dagile.Domain;

namespace Dagile.UnitTests.Domain;

public class AgendaTagTests
{
    [Theory]
    [InlineData(" ", "#112233", "name")]
    [InlineData("İş", " ", "color")]
    public void Create_RejectsBlankFields(string name, string color, string field)
    {
        Assert.Throws<ArgumentException>(field, () => AgendaTag.Create(name, color));
    }

    [Fact]
    public void Update_NormalizesColorAndKeepsTagIdentity()
    {
        var tag = AgendaTag.Create("İş", " aabbcc ");
        var id = tag.Id;
        Assert.Equal("#aabbcc", tag.Color);

        tag.Update(" Toplantı ", " #112233 ");

        Assert.Equal(id, tag.Id);
        Assert.Equal("Toplantı", tag.Name);
        Assert.Equal("#112233", tag.Color);
    }

    [Fact]
    public void Create_AppliesStorageLimitsAfterTrimmingAndAddingTheColorPrefix()
    {
        var name = new string('a', 100);
        var color = new string('b', 31);

        var tag = AgendaTag.Create($" {name} ", $" {color} ");

        Assert.Equal(name, tag.Name);
        Assert.Equal("#" + color, tag.Color);
        Assert.Throws<ArgumentException>("name", () => tag.Update(name + "a", color));
        Assert.Throws<ArgumentException>("color", () => tag.Update("Yeni", color + "b"));
        Assert.Equal(name, tag.Name);
        Assert.Equal("#" + color, tag.Color);
    }
}
