namespace SmartFridge.Tests;

/// <summary>Kézzel léptethető óra a tesztekhez (a „mai nap” így determinisztikus, és átléphetünk másnapra).</summary>
public sealed class TestTimeProvider(DateTimeOffset utcNow) : TimeProvider
{
    private DateTimeOffset _utcNow = utcNow;

    public override DateTimeOffset GetUtcNow() => _utcNow;

    public DateOnly Today => DateOnly.FromDateTime(_utcNow.UtcDateTime);

    public void Advance(TimeSpan by) => _utcNow += by;
}
