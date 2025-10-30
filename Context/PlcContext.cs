using Microsoft.EntityFrameworkCore;
using PlcWebTestt.Model;
using System.Collections.Generic;
using System.Reflection.Emit;


namespace PlcWebTestt.Context
{
    public class PlcContext : DbContext
    {
        public PlcContext(DbContextOptions<PlcContext> options) : base(options) { }

        public DbSet<PlcTag> PlcTags { get; set; }


        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<PlcTag>().ToTable("PlcTags");
           
        }
    }
}