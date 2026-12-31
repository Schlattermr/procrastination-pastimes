using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace BackendAPI.Models
{
    [Table("Users")] 
    public class User
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)] 
        public int UserId { get; set; }

        [Required]
        [StringLength(50)] 
        public required string Username { get; set; }

        [Required]
        [StringLength(255)] // Matches CHARACTER_MAXIMUM_LENGTH of PasswordHash column
        public required string PasswordHash { get; set; }
    }
}
