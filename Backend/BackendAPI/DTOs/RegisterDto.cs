using System.ComponentModel.DataAnnotations;

namespace BackendAPI.DTOs;

public class RegisterDto
{
    [Required, StringLength(50, MinimumLength = 3)]
    [RegularExpression("[A-Za-z0-9_.-]+", ErrorMessage = "Username may only contain letters, numbers, '_', '.' and '-'.")]
    public string Username { get; set; } = string.Empty;

    // bcrypt only uses the first 72 bytes of a password
    [Required, StringLength(72, MinimumLength = 8)]
    public string Password { get; set; } = string.Empty;
}
