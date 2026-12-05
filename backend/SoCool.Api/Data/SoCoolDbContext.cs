using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;
using SoCool.Api.DatabaseModels;

namespace SoCool.Api.Data;

public partial class SoCoolDbContext : DbContext
{
    public SoCoolDbContext(DbContextOptions<SoCoolDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Address> Addresses { get; set; }

    public virtual DbSet<Cart> Carts { get; set; }

    public virtual DbSet<Cart_item> Cart_items { get; set; }

    public virtual DbSet<Category> Categories { get; set; }

    public virtual DbSet<Order> Orders { get; set; }

    public virtual DbSet<Order_detail> Order_details { get; set; }

    public virtual DbSet<Product> Products { get; set; }

    public virtual DbSet<Product_attribute> Product_attributes { get; set; }

    public virtual DbSet<Product_image> Product_images { get; set; }

    public virtual DbSet<Refresh_token> Refresh_tokens { get; set; }

    public virtual DbSet<Review> Reviews { get; set; }

    public virtual DbSet<Role> Roles { get; set; }

    public virtual DbSet<User> Users { get; set; }

    public virtual DbSet<PasswordResetToken> PasswordResetTokens { get; set; }

    public virtual DbSet<User_role> User_roles { get; set; }

    public virtual DbSet<Variant> Variants { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Address>(entity =>
        {
            entity.HasKey(e => e.AddressId).HasName("PK__Addresse__091C2AFB05F053DB");

            entity.Property(e => e.AddressLine).HasMaxLength(255);
            entity.Property(e => e.City).HasMaxLength(100);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())");
            entity.Property(e => e.District).HasMaxLength(100);
            entity.Property(e => e.Phone).HasMaxLength(20);
            entity.Property(e => e.RecipientName).HasMaxLength(100);
            entity.Property(e => e.Ward).HasMaxLength(100);

            entity.HasOne(d => d.User).WithMany(p => p.Addresses)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Addresses__UserI__07C12930");
        });

        modelBuilder.Entity<Cart>(entity =>
        {
            entity.HasKey(e => e.CartId).HasName("PK__Cart__51BCD7B76E7F79EF");

            entity.ToTable("Cart");

            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("(sysdatetime())");

            entity.HasOne(d => d.User).WithMany(p => p.Carts)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Cart__UserId__2A164134");
        });

        modelBuilder.Entity<Cart_item>(entity =>
        {
            entity.HasKey(e => e.CartItemId).HasName("PK__Cart_ite__488B0B0A640F1878");

            entity.ToTable("Cart_item");

            entity.HasIndex(e => new { e.CartId, e.VariantId }, "UQ_Cart_item_Cart_Variant").IsUnique();

            entity.Property(e => e.Quantity).HasDefaultValue(1);
            entity.Property(e => e.UnitPrice).HasColumnType("decimal(18, 2)");

            entity.HasOne(d => d.Cart).WithMany(p => p.Cart_items)
                .HasForeignKey(d => d.CartId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Cart_item__CartI__2EDAF651");

            entity.HasOne(d => d.Variant).WithMany(p => p.Cart_items)
                .HasForeignKey(d => d.VariantId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Cart_item__Varia__2FCF1A8A");
        });

        modelBuilder.Entity<Category>(entity =>
        {
            entity.HasKey(e => e.CategoryId).HasName("PK__Categori__19093A0B1CDADB23");

            entity.Property(e => e.CategoryName).HasMaxLength(100);
            entity.Property(e => e.IsActive).HasDefaultValue(true);
        });

        modelBuilder.Entity<Order>(entity =>
        {
            entity.HasKey(e => e.OrderId).HasName("PK__Orders__C3905BCFE6747AB4");

            entity.Property(e => e.CustomerName).HasMaxLength(150);
            entity.Property(e => e.OrderDate).HasDefaultValueSql("(sysdatetime())");
            entity.Property(e => e.Phone).HasMaxLength(20);
            entity.Property(e => e.ShippingAddress).HasMaxLength(500);
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Pending");
            entity.Property(e => e.TotalAmount).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.PaymentMethod)
                .HasMaxLength(30)
                .HasDefaultValue("COD");
            entity.Property(e => e.OrderCode)
                .HasMaxLength(30);

entity.Property(e => e.PaymentStatus)
    .HasMaxLength(30)
    .HasDefaultValue("Unpaid");

entity.Property(e => e.PaymentDate)
    .HasColumnType("datetime2");

            entity.HasOne(d => d.User).WithMany(p => p.Orders)
                .HasForeignKey(d => d.UserId)
                .HasConstraintName("FK_Orders_Users");
        });

        modelBuilder.Entity<Order_detail>(entity =>
        {
            entity.HasKey(e => e.OrderDetailId).HasName("PK__OrderDet__D3B9D36C3C084703");

            entity.Property(e => e.UnitPrice).HasColumnType("decimal(18, 2)");

            entity.HasOne(d => d.Order).WithMany(p => p.Order_details)
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_OrderDetails_Orders");

            entity.HasOne(d => d.Product).WithMany(p => p.Order_details)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_OrderDetails_Products");

            entity.HasOne(d => d.Variant).WithMany(p => p.Order_details)
                .HasForeignKey(d => d.VariantId)
                .HasConstraintName("FK_OrderDetails_Variants");
        });

        modelBuilder.Entity<Product>(entity =>
        {
            entity.HasKey(e => e.ProductId).HasName("PK__Products__B40CC6CD096D00E6");

            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())");
            entity.Property(e => e.Description).HasMaxLength(1000);
            entity.Property(e => e.ImageUrl).HasMaxLength(500);
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.Price).HasColumnType("decimal(18, 2)");
            entity.Property(e => e.ProductName).HasMaxLength(200);

            entity.HasOne(d => d.Category).WithMany(p => p.Products)
                .HasForeignKey(d => d.CategoryId)
                .HasConstraintName("FK_Products_Categories");
        });

        modelBuilder.Entity<Product_attribute>(entity =>
        {
            entity.HasKey(e => e.AttributeId).HasName("PK__product___C18929EACE7576D3");

            entity.Property(e => e.AttributeName).HasMaxLength(100);
            entity.Property(e => e.AttributeValue).HasMaxLength(255);

            entity.HasOne(d => d.Product).WithMany(p => p.Product_attributes)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__product_a__Produ__160F4887");
        });

        modelBuilder.Entity<Product_image>(entity =>
        {
            entity.HasKey(e => e.ImageId).HasName("PK__product___7516F70CA2FE3353");

            entity.Property(e => e.ImageUrl).HasMaxLength(500);

            entity.HasOne(d => d.Product).WithMany(p => p.Product_images)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__product_i__Produ__1332DBDC");
        });

        modelBuilder.Entity<Refresh_token>(entity =>
        {
            entity.HasKey(e => e.RefreshTokenId).HasName("PK__Refresh___F5845E39038B4749");

            entity.ToTable("Refresh_token");

            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())");
            entity.Property(e => e.TokenHash).HasMaxLength(500);

            entity.HasOne(d => d.User).WithMany(p => p.Refresh_tokens)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Refresh_t__UserI__3A4CA8FD");
        });

        modelBuilder.Entity<Review>(entity =>
        {
            entity.HasKey(e => e.ReviewId).HasName("PK__Reviews__74BC79CE0E2E2551");

            entity.Property(e => e.Comment).HasMaxLength(1000);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetime())");

            entity.HasOne(d => d.Product).WithMany(p => p.Reviews)
                .HasForeignKey(d => d.ProductId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Reviews__Product__1F98B2C1");

            entity.HasOne(d => d.User).WithMany(p => p.Reviews)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__Reviews__UserId__1EA48E88");

            entity.HasOne(d => d.Order)
                .WithMany()
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Reviews_Orders");
        });

        modelBuilder.Entity<Role>(entity =>
        {
            entity.HasKey(e => e.RoleId).HasName("PK__Role__8AFACE1AE3CED92D");

            entity.ToTable("Role");

            entity.HasIndex(e => e.RoleName, "UQ__Role__8A2B61607635C4D9").IsUnique();

            entity.Property(e => e.Description).HasMaxLength(255);
            entity.Property(e => e.RoleName).HasMaxLength(50);
        });

        
modelBuilder.Entity<User>(entity =>
{
    entity.HasKey(e => e.UserId).HasName("PK__Users__1788CC4CA2946387");

    entity.HasIndex(e => e.Email, "UQ__Users__A9D105347153FA1E").IsUnique();

    entity.Property(e => e.Address).HasMaxLength(500);

    entity.Property(e => e.Avatar)
        .HasMaxLength(500);

    entity.Property(e => e.Gender)
        .HasMaxLength(20);

    entity.Property(e => e.DateOfBirth)
        .HasColumnType("date");

    entity.Property(e => e.CreatedAt)
        .HasDefaultValueSql("(sysdatetime())");

    entity.Property(e => e.Email).HasMaxLength(256);

    entity.Property(e => e.FullName).HasMaxLength(150);

    entity.Property(e => e.PasswordHash).HasMaxLength(500);

    entity.Property(e => e.Phone).HasMaxLength(20);

    entity.Property(e => e.Role)
        .HasMaxLength(20)
        .HasDefaultValue("Customer");

    entity.Property(e => e.IsActive)
        .HasDefaultValue(true);
});


        modelBuilder.Entity<User_role>(entity =>
        {
            entity.HasKey(e => new { e.UserId, e.RoleId }).HasName("PK_user_roles");

            entity.Property(e => e.AssignedAt).HasDefaultValueSql("(sysdatetime())");

            entity.HasOne(d => d.Role).WithMany(p => p.User_roles)
                .HasForeignKey(d => d.RoleId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__user_role__RoleI__1AD3FDA4");

            entity.HasOne(d => d.User).WithMany(p => p.User_roles)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK__user_role__UserI__19DFD96B");
        });

        modelBuilder.Entity<Variant>(entity =>
{
    entity.HasKey(e => e.VariantId)
        .HasName("PK__Variants__0EA23384E39DCC39");

    // Mỗi sản phẩm không được trùng tổ hợp kích thước và màu sắc
    entity.HasIndex(
        e => new { e.ProductId, e.Size, e.Color },
        "UQ_Variants_Product_Size_Color"
    ).IsUnique();

    // Màu sắc bắt buộc nhập
    entity.Property(e => e.Color)
        .HasMaxLength(50)
        .IsRequired();

    entity.Property(e => e.IsActive)
        .HasDefaultValue(true);

    entity.Property(e => e.SKU)
        .HasMaxLength(100);

    // Kích thước bắt buộc nhập
    entity.Property(e => e.Size)
        .HasMaxLength(20)
        .IsRequired();

    entity.HasOne(d => d.Product)
        .WithMany(p => p.Variants)
        .HasForeignKey(d => d.ProductId)
        .OnDelete(DeleteBehavior.ClientSetNull)
        .HasConstraintName("FK_Variants_Products");
});

modelBuilder.Entity<PasswordResetToken>(entity =>
{
    entity.HasKey(e => e.Id);

    entity.ToTable("PasswordResetTokens");

    entity.Property(e => e.OtpHash)
        .HasMaxLength(500)
        .IsRequired();

    entity.Property(e => e.ExpiresAt)
        .HasColumnType("datetime2");

    entity.Property(e => e.CreatedAt)
        .HasColumnType("datetime2")
        .HasDefaultValueSql("(sysdatetime())");

    entity.Property(e => e.IsUsed)
        .HasDefaultValue(false);

    entity.Property(e => e.FailedAttempts)
        .HasDefaultValue(0);

    entity.HasIndex(e => e.UserId);

    entity.HasOne(e => e.User)
        .WithMany(u => u.PasswordResetTokens)
        .HasForeignKey(e => e.UserId)
        .OnDelete(DeleteBehavior.Cascade)
        .HasConstraintName("FK_PasswordResetTokens_Users");
});


        OnModelCreatingPartial(modelBuilder);
    }


    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
