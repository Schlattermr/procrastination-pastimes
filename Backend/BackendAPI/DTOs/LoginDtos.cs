using System.ComponentModel.DataAnnotations;

namespace BackendAPI.DTOs;

public class LoginDto
{
    [Required, StringLength(50)]
    public string Username { get; set; } = string.Empty;

    // Upper bound only, so accounts created before the registration rules can still log in
    [Required, StringLength(256)]
    public string Password { get; set; } = string.Empty;
}
