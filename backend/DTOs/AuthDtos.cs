namespace SmartFridge.Api.DTOs;

public class RegisterRequestDto
{
    public string? UserName { get; set; }
    public string? Email { get; set; }
    public string? Password { get; set; }
}

public class LoginRequestDto
{
    public string? Email { get; set; }
    public string? Password { get; set; }
}

public class UserResponseDto
{
    public int Id { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
