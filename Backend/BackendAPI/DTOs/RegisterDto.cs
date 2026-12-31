using System.ComponentModel.DataAnnotations;
using System.Text;
using Managers;

namespace BackendAPI.DTOs;

public class RegisterDto : IValidatableObject
{
    [Required, StringLength(50, MinimumLength = 3)]
    [RegularExpression("[A-Za-z0-9_.-]+", ErrorMessage = "Username may only contain letters, numbers, '_', '.' and '-'.")]
    public string Username { get; set; } = string.Empty;

    [Required, StringLength(72, MinimumLength = 8)]
    public string Password { get; set; } = string.Empty;

    // bcrypt ignores everything after 72 bytes, and some characters take several
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Encoding.UTF8.GetByteCount(Password) > 72)
        {
            yield return new ValidationResult("Password is too long. Use fewer accented letters, symbols or emoji.", [nameof(Password)]);
        }
        if (CommonPasswords.Contains(Password) || Password.Equals(Username, StringComparison.OrdinalIgnoreCase))
        {
            yield return new ValidationResult("That password is too easy to guess. Try a few unrelated words.", [nameof(Password)]);
        }
    }
}
