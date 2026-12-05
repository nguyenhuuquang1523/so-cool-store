using System;
using System.Collections.Generic;

namespace SoCool.Api.DatabaseModels;

public partial class Role
{
    public int RoleId { get; set; }

    public string RoleName { get; set; } = null!;

    public string? Description { get; set; }

    public virtual ICollection<User_role> User_roles { get; set; } = new List<User_role>();
}
