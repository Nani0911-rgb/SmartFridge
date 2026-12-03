using Quartz;
using SmartFridge.Api.Services;

namespace SmartFridge.Api.Jobs;

/// <summary>
/// Naponta létrehozza a lejárati értesítéseket minden felhasználónak. A logika az
/// <see cref="ExpirationNotificationService"/>-ben van, ugyanaz, mint a <c>GET /api/notifications</c>-é (#45).
/// </summary>
[DisallowConcurrentExecution]
public class ExpirationNotificationJob : IJob
{
    private readonly ExpirationNotificationService _notifications;
    private readonly ILogger<ExpirationNotificationJob> _logger;

    public ExpirationNotificationJob(
        ExpirationNotificationService notifications,
        ILogger<ExpirationNotificationJob> logger)
    {
        _notifications = notifications;
        _logger = logger;
    }

    public async Task Execute(IJobExecutionContext context)
    {
        var created = await _notifications.CreateDueNotificationsAsync(cancellationToken: context.CancellationToken);

        _logger.LogInformation("Quartz: {Count} új lejárati értesítés létrehozva.", created);
    }
}
